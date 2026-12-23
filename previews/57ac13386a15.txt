function [IDX,Center] = kmeans(X,k)
%KMEANS Cluster multivariate data using the k-means++ algorithm.
%   [L,C] = kmeans(X,k) produces a 1-by-size(X,2) vector L with one class
%   label per column in X and a size(X,1)-by-k matrix C containing the
%   centers corresponding to each class.

%   Version: 07/08/11
%   Authors: Laurent Sorber (Laurent.Sorber@cs.kuleuven.be)
%
%   References:
%   [1] J. B. MacQueen, "Some Methods for Classification and Analysis of
%       MultiVariate Observations", in Proc. of the fifth Berkeley
%       Symposium on Mathematical Statistics and Probability, L. M. L. Cam
%       and J. Neyman, eds., vol. 1, UC Press, 1967, pp. 281-297.
%   [2] D. Arthur and S. Vassilvitskii, "k-means++: The Advantages of
%       Careful Seeding", Technical Report 2006-13, Stanford InfoLab, 2006.

X = X'; % the row represent a object.

IDX = [];
L1 = 0;

while length(unique(IDX)) ~= k
    
    Center = X(:,1+round(rand*(size(X,2)-1)));
    IDX = ones(1,size(X,2));
    for i = 2:k
        D = X-Center(:,IDX);
        D = cumsum(sqrt(dot(D,D)));
        if D(end) == 0, Center(:,i:k) = X(:,ones(1,k-i+1));
            return;
        end
        Center(:,i) = X(:,find(rand < D/D(end),1));
        [~,IDX] = max(bsxfun(@minus,2*real(Center'*X),dot(Center,Center).'));
    end
    
    while any(IDX ~= L1)
        L1 = IDX;
        for i = 1:k
            ind = IDX==i;
            Center(:,i) = sum(X(:,ind),2)/sum(ind);
        end
        [~,IDX] = max(bsxfun(@minus,2*real(Center'*X),dot(Center,Center).'),[],1);
    end
    
end
IDX = IDX';

% remove the mini-clusters whose members less than a threshold
MINPTS = 0;
if MINPTS > 1
    ClusterID = max(IDX);
    
    if ClusterID>0
        clearnIDX = zeros(ClusterID,1);
        for i=1:(ClusterID)
            clusID=(IDX==i);
            if(sum(clusID)<=MINPTS)
                clearnIDX(i)=i;
            end
        end
        clearnIDX = clearnIDX(clearnIDX~=0);
        for i=1:length(clearnIDX)
            clus_id=clearnIDX(i);
            IDX(IDX==clus_id)=0;
        end
        class = unique(IDX(IDX~=0));
        classnums=length(class);
        for c=1:classnums
            IDX(IDX==class(c))=c;
        end
    end
    clear ClusterID  clearnIDX  clusID  clus_id  class  classnums;
end
%
Center = Center';
end % // kmeans()
